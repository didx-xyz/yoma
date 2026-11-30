using FluentValidation;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;
using Xunit;
using Yoma.Core.Domain.Core;
using Yoma.Core.Domain.Lookups.Interfaces;
using Yoma.Core.Domain.PartnerSync;
using Yoma.Core.Domain.PartnerSync.Interfaces;
using Yoma.Core.Domain.PartnerSync.Interfaces.Lookups;
using Yoma.Core.Domain.PartnerSync.Interfaces.Provider;
using Yoma.Core.Domain.PartnerSync.Models;
using Yoma.Core.Domain.PartnerSync.Services;

namespace Yoma.Core.Test.PartnerSync
{
  public class SyncUserAuthenticationServiceTests
  {
    [Theory]
    [InlineData(SyncPartner.Alison, false)]
    [InlineData(SyncPartner.Alison, null)]
    public async Task UnverifiedEmailCannotBeUsedForPartnerAuthentication(SyncPartner partner, bool? confirmed)
    {
      var fixture = new Fixture(partner);
      fixture.User.EmailConfirmed = confirmed;

      var error = await Assert.ThrowsAsync<ValidationException>(() => fixture.Authenticate());

      Assert.Equal("Email", Assert.Single(error.Errors).PropertyName);
      fixture.Factory.Verify(o => o.CreateClient<ISyncProviderClientUserAuthentication>(It.IsAny<SyncPartner>()), Times.Never);
      fixture.State.Verify(o => o.UpsertUserSyncInfo(It.IsAny<Guid>(), It.IsAny<SyncInfoUserPartner>()), Times.Never);
    }

    [Theory]
    [InlineData(null, false)]
    [InlineData("", false)]
    [InlineData("  ", false)]
    [InlineData("partner-user", true)]
    [InlineData(" partner-user ", true)]
    public void IsLinked_IsDerivedAndNotSerialized(string? externalId, bool expected)
    {
      var info = new SyncInfoUserPartner { ExternalId = externalId };

      Assert.Equal(expected, info.IsLinked);
      Assert.DoesNotContain("IsLinked", Newtonsoft.Json.JsonConvert.SerializeObject(info));

      info.ExternalId = expected ? null : "new-link";
      Assert.Equal(!expected, info.IsLinked);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(null)]
    public async Task UmuziCorrelationRedirectDoesNotRequireVerifiedEmail(bool? confirmed)
    {
      var fixture = new Fixture(SyncPartner.Umuzi);
      fixture.User.EmailConfirmed = confirmed;

      var result = await fixture.Authenticate();

      Assert.Equal("https://partner.example/authenticated", result!.URL);
      fixture.Provider.Verify(provider => provider.Authenticate(It.Is<SyncRequestUserAuthentication>(
        request => request.UserId == fixture.User.Id)), Times.Once);
    }

    [Fact]
    public async Task LinkedAlisonUserStillRequiresVerifiedEmail()
    {
      var fixture = new Fixture(SyncPartner.Alison);
      fixture.User.EmailConfirmed = false;
      fixture.State.Setup(service => service.GetUserSyncInfo(fixture.User.Id)).Returns(new SyncInfoUser
      {
        Partners = [new SyncInfoUserPartner { Partner = SyncPartner.Alison, ExternalId = "existing-user" }]
      });

      var error = await Assert.ThrowsAsync<ValidationException>(() => fixture.Authenticate());

      Assert.Equal("Email", Assert.Single(error.Errors).PropertyName);
      fixture.Provider.Verify(provider => provider.Authenticate(It.IsAny<SyncRequestUserAuthentication>()), Times.Never);
    }

    [Theory]
    [InlineData(SyncPartner.Alison, "user@example.com")]
    [InlineData(SyncPartner.IXO, "user@example.com")]
    [InlineData(SyncPartner.IXO, null)]
    [InlineData(SyncPartner.IXO, "")]
    [InlineData(SyncPartner.IXO, "  ")]
    public async Task MissingProfile_ThrowsValidationBeforeCallingProvider(SyncPartner partner, string? email)
    {
      var fixture = new Fixture(partner);
      fixture.User.Email = email;
      fixture.User.PhoneNumber = "+27820000001";
      fixture.User.PhoneNumberConfirmed = true;
      fixture.User.FirstName = " ";
      fixture.User.Surname = null;
      fixture.User.CountryId = null;

      var error = await Assert.ThrowsAsync<ValidationException>(() => fixture.Authenticate());

      Assert.Equal(["FirstName", "Surname", "Country"], error.Errors.Select(o => o.PropertyName));
      fixture.Factory.Verify(o => o.CreateClient<ISyncProviderClientUserAuthentication>(It.IsAny<SyncPartner>()), Times.Never);
      fixture.State.Verify(o => o.UpsertUserSyncInfo(It.IsAny<Guid>(), It.IsAny<SyncInfoUserPartner>()), Times.Never);
    }

    [Theory]
    [InlineData(SyncPartner.Alison)]
    [InlineData(SyncPartner.IXO)]
    public async Task CompleteProfile_Authenticates(SyncPartner partner)
    {
      var fixture = new Fixture(partner);
      var result = await fixture.Authenticate();

      Assert.Equal("https://partner.example/authenticated", result!.URL);
      fixture.Provider.Verify(o => o.Authenticate(It.IsAny<SyncRequestUserAuthentication>()), Times.Once);
    }

    [Fact]
    public async Task AlisonWithoutEmail_PreservesProviderRedirectBehaviour()
    {
      var fixture = new Fixture(SyncPartner.Alison);
      fixture.User.Email = null;
      fixture.User.FirstName = null;
      fixture.User.Surname = null;
      fixture.User.CountryId = null;

      await fixture.Authenticate();

      fixture.Provider.Verify(o => o.Authenticate(It.IsAny<SyncRequestUserAuthentication>()), Times.Once);
    }

    [Fact]
    public async Task PhoneOnlyIXOUser_PassesPhoneAndPersistsPartnerLink()
    {
      var fixture = new Fixture(SyncPartner.IXO);
      fixture.User.Email = null;
      fixture.User.EmailConfirmed = null;
      fixture.User.Username = "+27820000001";
      fixture.User.PhoneNumber = "+27820000001";
      fixture.User.PhoneNumberConfirmed = true;
      fixture.Provider.Setup(o => o.Authenticate(It.IsAny<SyncRequestUserAuthentication>()))
        .ReturnsAsync(new SyncResultUserAuthentication
        {
          URL = "https://partner.example/authenticated",
          UserSyncInfo = new SyncInfoUserPartner { Partner = SyncPartner.IXO, ExternalId = "ixo-user" }
        });

      var result = await fixture.Authenticate();

      Assert.Equal("https://partner.example/authenticated", result!.URL);
      fixture.Provider.Verify(o => o.Authenticate(It.Is<SyncRequestUserAuthentication>(request =>
        request.UserId == fixture.User.Id && request.Username == fixture.User.Username &&
        request.Email == null && request.PhoneNumber == fixture.User.PhoneNumber)), Times.Once);
      fixture.State.Verify(o => o.UpsertUserSyncInfo(fixture.User.Id, It.Is<SyncInfoUserPartner>(info =>
        info.Partner == SyncPartner.IXO && info.ExternalId == "ixo-user" && info.DateLastRedirect.HasValue)), Times.Once);
    }

    [Fact]
    public async Task LinkedAlisonUser_DoesNotRequireRegistrationProfile()
    {
      var fixture = new Fixture(SyncPartner.Alison);
      fixture.User.FirstName = null;
      fixture.User.Surname = null;
      fixture.User.CountryId = null;
      fixture.State.Setup(o => o.GetUserSyncInfo(fixture.User.Id)).Returns(new SyncInfoUser
      {
        Partners = [new SyncInfoUserPartner { Partner = SyncPartner.Alison, ExternalId = "existing-user" }]
      });

      await fixture.Authenticate();

      fixture.Provider.Verify(o => o.Authenticate(It.IsAny<SyncRequestUserAuthentication>()), Times.Once);
    }

    [Fact]
    public async Task UnknownCountry_RequiresProfileCorrection()
    {
      var fixture = new Fixture(SyncPartner.IXO);
      fixture.User.CountryId = Guid.NewGuid();

      var error = await Assert.ThrowsAsync<ValidationException>(() => fixture.Authenticate());

      Assert.Equal("Country", Assert.Single(error.Errors).PropertyName);
    }

    [Theory]
    [InlineData(SyncPartner.SAYouth)]
    [InlineData(SyncPartner.Jobberman)]
    [InlineData(SyncPartner.Alison)]
    [InlineData(SyncPartner.JobJack)]
    [InlineData(SyncPartner.IXO)]
    [InlineData(SyncPartner.Umuzi)]
    public async Task PartnerWithoutAuthentication_PreservesDefaultUrl(SyncPartner partner)
    {
      var fixture = new Fixture(partner, false);
      fixture.User.FirstName = null;
      fixture.User.EmailConfirmed = false;

      var result = await fixture.Authenticate();

      Assert.Equal("https://partner.example/opportunity", result!.URL);
      fixture.Factory.Verify(o => o.CreateClient<ISyncProviderClientUserAuthentication>(It.IsAny<SyncPartner>()), Times.Never);
    }

    [Theory]
    [InlineData(SyncPartner.Alison)]
    [InlineData(SyncPartner.IXO)]
    public async Task ProviderOutage_PreservesBestEffortFallback(SyncPartner partner)
    {
      var fixture = new Fixture(partner);
      if (partner == SyncPartner.IXO)
      {
        fixture.User.Email = null;
        fixture.User.PhoneNumber = "+27820000001";
        fixture.User.PhoneNumberConfirmed = true;
      }
      fixture.Provider.Setup(o => o.Authenticate(It.IsAny<SyncRequestUserAuthentication>()))
        .ThrowsAsync(new HttpRequestException("Partner unavailable"));

      var result = await fixture.Authenticate();

      Assert.Equal("https://partner.example/opportunity", result!.URL);
    }

    public static IEnumerable<object?[]> IXOContactCases()
    {
      foreach (var email in new[] { null, "", "  ", "user@example.com" })
        foreach (var phone in new[] { null, "", "  ", "+27820000001" })
          foreach (var emailConfirmed in new bool?[] { null, false, true })
            foreach (var phoneConfirmed in new bool?[] { null, false, true })
              foreach (var linked in new[] { false, true })
                yield return [email, emailConfirmed, phone, phoneConfirmed, linked];
    }

    [Theory]
    [MemberData(nameof(IXOContactCases))]
    public async Task IXOContacts_OnlyConfirmedNonEmptyValuesReachProvider(
      string? email, bool? emailConfirmed, string? phone, bool? phoneConfirmed, bool linked)
    {
      var fixture = new Fixture(SyncPartner.IXO);
      fixture.User.Email = email;
      fixture.User.EmailConfirmed = emailConfirmed;
      fixture.User.PhoneNumber = phone;
      fixture.User.PhoneNumberConfirmed = phoneConfirmed;
      if (linked) fixture.SetExistingLink(SyncPartner.IXO);
      var expectedEmail = emailConfirmed == true && !string.IsNullOrWhiteSpace(email) ? email : null;
      var expectedPhone = phoneConfirmed == true && !string.IsNullOrWhiteSpace(phone) ? phone : null;

      if (expectedEmail == null && expectedPhone == null)
      {
        var error = await Assert.ThrowsAsync<ValidationException>(() => fixture.Authenticate());
        Assert.Contains("verify your email address or phone number", Assert.Single(error.Errors).ErrorMessage);
        fixture.Factory.Verify(o => o.CreateClient<ISyncProviderClientUserAuthentication>(It.IsAny<SyncPartner>()), Times.Never);
        fixture.State.Verify(o => o.UpsertUserSyncInfo(It.IsAny<Guid>(), It.IsAny<SyncInfoUserPartner>()), Times.Never);
      }
      else
      {
        var result = await fixture.Authenticate();
        Assert.Equal("https://partner.example/authenticated", result!.URL);
        fixture.Provider.Verify(o => o.Authenticate(It.Is<SyncRequestUserAuthentication>(request =>
          request.Email == expectedEmail && request.PhoneNumber == expectedPhone &&
          request.UserId == fixture.User.Id && request.Username == fixture.User.Username)), Times.Once);
      }

      // Filtering the outbound request must not mutate the persisted user's contact details.
      Assert.Equal(email, fixture.User.Email);
      Assert.Equal(phone, fixture.User.PhoneNumber);
      Assert.Equal(emailConfirmed, fixture.User.EmailConfirmed);
      Assert.Equal(phoneConfirmed, fixture.User.PhoneNumberConfirmed);
    }

    public static IEnumerable<object?[]> ExistingPartnerContactCases()
    {
      var emails = new (string? Value, bool? Confirmed)[]
      {
        (null, null), ("user@example.com", false), ("user@example.com", null), ("user@example.com", true)
      };
      var phones = new (string? Value, bool? Confirmed)[]
      {
        (null, null), ("+27820000001", false), ("+27820000001", null), ("+27820000001", true)
      };
      foreach (var partner in new[] { SyncPartner.Alison, SyncPartner.Umuzi })
        foreach (var email in emails)
          foreach (var phone in phones)
            foreach (var linked in new[] { false, true })
              foreach (var completeProfile in new[] { false, true })
                yield return [partner, email.Value, email.Confirmed, phone.Value, phone.Confirmed, linked, completeProfile];
    }

    [Theory]
    [MemberData(nameof(ExistingPartnerContactCases))]
    public async Task ExistingPartners_PreserveContactAndProfileRules(
      SyncPartner partner, string? email, bool? emailConfirmed, string? phone, bool? phoneConfirmed,
      bool linked, bool completeProfile)
    {
      var fixture = new Fixture(partner);
      fixture.User.Email = email;
      fixture.User.EmailConfirmed = emailConfirmed;
      fixture.User.PhoneNumber = phone;
      fixture.User.PhoneNumberConfirmed = phoneConfirmed;
      if (linked) fixture.SetExistingLink(partner);
      if (!completeProfile)
      {
        fixture.User.FirstName = null;
        fixture.User.Surname = null;
        fixture.User.CountryId = null;
      }

      // Compare with the pre-change contract: Alison needs verified email when present,
      // and a registration profile only for a new email-based link. Umuzi needs neither.
      var rejectEmail = partner == SyncPartner.Alison && email != null && emailConfirmed != true;
      var rejectProfile = partner == SyncPartner.Alison && email != null && !linked && !completeProfile;
      if (rejectEmail || rejectProfile)
      {
        var error = await Assert.ThrowsAsync<ValidationException>(() => fixture.Authenticate());
        Assert.Equal(rejectEmail ? ["Email"] : new[] { "FirstName", "Surname", "Country" },
          error.Errors.Select(o => o.PropertyName));
        fixture.Factory.Verify(o => o.CreateClient<ISyncProviderClientUserAuthentication>(It.IsAny<SyncPartner>()), Times.Never);
      }
      else
      {
        var result = await fixture.Authenticate();
        Assert.Equal("https://partner.example/authenticated", result!.URL);
        fixture.Provider.Verify(o => o.Authenticate(It.Is<SyncRequestUserAuthentication>(request =>
          request.Email == email && request.PhoneNumber == phone && request.UserId == fixture.User.Id)), Times.Once);
      }
    }

    [Theory]
    [InlineData(SyncPartner.SAYouth)]
    [InlineData(SyncPartner.Jobberman)]
    [InlineData(SyncPartner.JobJack)]
    [InlineData((SyncPartner)999)]
    public async Task UnsupportedAuthenticationPartner_DoesNotReceiveUserDetails(SyncPartner partner)
    {
      var fixture = new Fixture(partner);

      var result = await fixture.Authenticate();

      // Unsupported rules use the existing logged best-effort fallback, never an implicit contact policy.
      Assert.Equal("https://partner.example/opportunity", result!.URL);
      fixture.Factory.Verify(o => o.CreateClient<ISyncProviderClientUserAuthentication>(It.IsAny<SyncPartner>()), Times.Never);
      fixture.State.Verify(o => o.UpsertUserSyncInfo(It.IsAny<Guid>(), It.IsAny<SyncInfoUserPartner>()), Times.Never);
    }

    private sealed class Fixture
    {
      public readonly Mock<ISyncStateService> State = new();
      public readonly Mock<ISyncProviderClientFactoryResolver> Factory = new();
      public readonly Mock<ISyncProviderClientUserAuthentication> Provider = new();
      public readonly Domain.Entity.Models.User User;
      private readonly SyncUserAuthenticationService _service;
      private readonly SyncInfoEntity _syncInfo;

      public Fixture(SyncPartner partner, bool authenticationEnabled = true)
      {
        var countryId = Guid.NewGuid();
        User = new Domain.Entity.Models.User
        {
          Id = Guid.NewGuid(),
          Username = "user@example.com",
          Email = "user@example.com",
          EmailConfirmed = true,
          FirstName = "Test",
          Surname = "User",
          CountryId = countryId
        };
        var countries = new Mock<ICountryService>();
        countries.Setup(o => o.GetByIdOrNull(countryId)).Returns(new Domain.Lookups.Models.Country
        {
          Id = countryId,
          Name = "South Africa",
          CodeAlpha2 = "ZA"
        });
        var partners = new Mock<IPartnerService>();
        partners.Setup(o => o.GetByName(partner.ToString())).Returns(new Domain.PartnerSync.Models.Lookups.Partner
        {
          Name = partner.ToString(),
          SyncCapabilitiesParsed = new()
          {
            [SyncType.Pull] = new()
            {
              [EntityType.Opportunity] = authenticationEnabled ? [SyncScope.UserAuthentication] : []
            }
          }
        });
        Factory.Setup(o => o.CreateClient<ISyncProviderClientUserAuthentication>(partner)).Returns(Provider.Object);
        Provider.Setup(o => o.Authenticate(It.IsAny<SyncRequestUserAuthentication>()))
          .ReturnsAsync(new SyncResultUserAuthentication { URL = "https://partner.example/authenticated" });
        _service = new SyncUserAuthenticationService(NullLogger<SyncUserAuthenticationService>.Instance,
          State.Object, countries.Object, partners.Object, Factory.Object);
        _syncInfo = new SyncInfoEntity
        {
          SyncType = SyncType.Pull,
          Partners = [new SyncInfoEntityPartner
          {
            Partner = partner, EntityType = EntityType.Opportunity, ExternalId = "opportunity-1",
            URL = "https://partner.example/opportunity"
          }]
        };
      }

      public Task<SyncInfoEntityPartner?> Authenticate() => _service.Authenticate(User, _syncInfo);

      public void SetExistingLink(SyncPartner partner) => State.Setup(o => o.GetUserSyncInfo(User.Id))
        .Returns(new SyncInfoUser
        {
          Partners = [new SyncInfoUserPartner { Partner = partner, ExternalId = "existing-user" }]
        });
    }
  }
}
